"""Run python reference.py from this directory to compare batch.mjs with SciPy.

Each nonempty cell shares one continuous weight. Sample counts times those
weights must reproduce both sets of margins. The total is fixed, so the two
rate extrema come from linear objectives. Input bounds use hundredths.
"""

import json
import math
import random
import subprocess
import sys
from fractions import Fraction
from itertools import batched, product

import numpy as np
from scipy.optimize import linprog

SEED = 20261227
TOL = 1e-8


def lp(case):
    """Optimize the weights directly. The least cap is a separate variable."""
    rows, cols = case["rows"], case["cols"]
    cells = [(i, j, n) for i, row in enumerate(case["n"])
             for j, n in enumerate(row) if n]
    k = len(cells)
    if not k:
        return None, None, None
    eq = np.zeros((len(rows) + len(cols), k + 1))
    for h, (i, j, n) in enumerate(cells):
        eq[i, h] = eq[len(rows) + j, h] = n
    floor, cap = case["floor"] / 100, case["cap"] / 100

    def solve(cost, bounds, **options):
        result = linprog(cost, A_eq=eq[:, :len(cost)], b_eq=rows + cols,
                         bounds=bounds, method="highs", **options)
        if result.status == 2:
            return None
        if not result.success:
            raise RuntimeError(result.message)
        return float(result.fun)

    least = solve([0] * k + [1], (floor, None),
                  A_ub=np.column_stack((np.eye(k), -np.ones(k))),
                  b_ub=np.zeros(k))
    objective = np.array([case["y"][i][j] for i, j, _ in cells])
    lower = solve(objective, (floor, cap))
    if lower is None:
        return least, None, None
    upper = solve(-objective, (floor, cap))
    return least, lower / sum(rows), -upper / sum(rows)


def enumerate_grid(case):
    """Enumerate 2 by 2 tables with zero or one sample per cell.

    Given upper-left mass x, every mass is an integer plus or minus x.
    Empty cells force zeros. The chosen bounds give half-integral interval
    endpoints. The maximum weight is piecewise linear with bends only at
    intersections of opposite slopes, also half-integral. Hence this grid
    contains an exact minimizer and both constrained rate extrema.
    """
    a, b = case["rows"]
    c, _ = case["cols"]
    n = sum(case["n"], [])
    y = sum(case["y"], [])
    least = None
    scores = []
    for x in range(2 * min(a, c) + 1):
        twice = [x, 2*a - x, 2*c - x, 2*(b-c) + x]
        if any(50*m < case["floor"] * count or (not count and m)
               for count, m in zip(n, twice)):
            continue
        bound = Fraction(max(twice), 2)
        least = bound if least is None else min(least, bound)
        if 100 * bound <= case["cap"]:
            scores.append(Fraction(sum(m*s for m, s in zip(twice, y)), 2*(a+b)))
    return least, min(scores, default=None), max(scores, default=None)


def small_cases():
    for states in product(range(3), repeat=4):
        n = [[int(v > 0) for v in row] for row in batched(states, 2)]
        y = [[int(v == 2) for v in row] for row in batched(states, 2)]
        for total in (1, 2, 3):
            for a, c in product(range(total + 1), repeat=2):
                for floor, cap in [(0, 100), (0, 200), (50, 150)]:
                    yield dict(rows=[a, total-a], cols=[c, total-c],
                               n=n, y=y, floor=floor, cap=cap)


def seeded_cases():
    rng = random.Random(SEED)

    def split(total, length):
        cuts = [0, *sorted(rng.randint(0, total) for _ in range(length-1)), total]
        return [b-a for a, b in zip(cuts, cuts[1:])]

    for trial in range(320):
        kind = trial % 5
        r, c = (12, 12) if kind == 4 else (rng.randint(1, 12), rng.randint(1, 12))
        density = (0.3, 0.6, 0.95, 0.5, 1)[kind]
        size = 10000 if kind == 4 else 100
        n = [[rng.randint(1, size) if rng.random() < density else 0
              for _ in range(c)] for _ in range(r)]
        n[0][0] = size
        y = [[rng.randint(0, count) for count in row] for row in n]
        floor = rng.choice([0, 1, 25, 50, 99, 100])
        cap = rng.choice([100, 101, 175, 250, 500, 1000])
        if kind == 3:
            # Independent margins challenge sparse support and the floor.
            total = rng.randint(1, 5000)
            rows, cols = split(total, r), split(total, c)
        else:
            # Start with an integer mass table that witnesses feasibility.
            mass = [[rng.randint((v*floor + 99)//100, v*cap//100)
                     if kind in (1, 2) else v for v in row] for row in n]
            rows, cols = list(map(sum, mass)), list(map(sum, zip(*mass)))
            if kind == 0:
                # At the global average, every weight must equal the cap.
                cap = rng.choice([99, 100])
                floor = min(floor, cap)
            elif kind == 4:
                # One-unit perturbations near binding constraints.
                rows[0] -= 1
                rows[1] += 1
        yield dict(rows=rows, cols=cols, n=n, y=y, floor=floor, cap=cap)


def compare(case, actual, oracle, errors):
    least, low, high = oracle(case)
    feasible = low is not None
    if actual["feasible"] is not feasible:
        raise AssertionError(f"expected feasible={feasible}")

    def check_number(key, value, fraction, expected):
        if isinstance(expected, Fraction) and fraction != expected:
            raise AssertionError(f"expected exact {key}={expected}")
        error = max(abs(value - float(expected)), abs(float(fraction) - float(expected)))
        if not math.isfinite(error) or error > TOL:
            raise AssertionError(f"expected {key}={expected}")
        errors[key] = max(errors[key], error)

    result = actual["minimum"]
    if (result is None) != (least is None):
        raise AssertionError(f"expected minimum={least}")
    if result is not None:
        num, den = result["num"], result["den"]
        if type(num) is not int or type(den) is not int or num < 0 or den <= 0:
            raise AssertionError("invalid minimum fraction")
        fraction = Fraction(num, den)
        check_number("minimum", float(fraction), fraction, least)
        if (100 * fraction <= case["cap"]) != feasible:
            raise AssertionError("minimum inconsistent with feasibility")
    for key, expected in [("low", low), ("high", high)]:
        if not feasible:
            if key in actual:
                raise AssertionError("infeasible case returned endpoints")
            continue
        value = actual[key]["value"]
        if type(value) not in (int, float) or not 0 <= value <= 1:
            raise AssertionError(f"invalid {key}")
        fraction = Fraction(*map(int, actual[key]["fraction"]))
        check_number(key, value, fraction, expected)


def check(cases, oracle):
    errors = dict(minimum=0, low=0, high=0)
    count = feasible = impossible = 0
    for batch in batched(cases, 500):
        run = subprocess.run(["node", "batch.mjs"], text=True, input=json.dumps(batch),
                             capture_output=True, timeout=60)
        if run.returncode:
            print(json.dumps(batch), file=sys.stderr)
            raise RuntimeError(run.stderr)
        for case, actual in zip(batch, json.loads(run.stdout), strict=True):
            try:
                compare(case, actual, oracle, errors)
            except Exception:
                print(json.dumps(dict(index=count, case=case, actual=actual)), file=sys.stderr)
                raise
            count += 1
            feasible += actual["feasible"]
            impossible += actual["minimum"] is None
    return dict(cases=count, feasible=feasible, no_finite_cap=impossible,
                max_absolute_error=errors)


if __name__ == "__main__":
    print(json.dumps(dict(seed=SEED, tolerance=TOL,
                          scipy=check(seeded_cases(), lp),
                          exhaustive=check(small_cases(), enumerate_grid))))
