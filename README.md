# RakeProof

[Open RakeProof](https://loaff123.github.io/rakeproof/) · [简体中文](#简体中文)

A simulated panel of 270 people gives **60.48%** support for longer opening
hours after ordinary raking. Fix the same two sets of targets and allow each
weight to range from 1 to 3.5. Support can be as low as **53.47%** or as high
as **65.79%**. The margins alone cannot establish 60% support.

RakeProof finds the lowest feasible cap on a common weight scale. It supplies
two tables attaining the extreme yes shares or a specific inequality explaining
a conflict. A separate verifier checks the proof without running the search.
Use it before trimming a survey or presenting a headline. Never choose a
weighting system just to reach an outcome.

## Try it

Run locally with Node 24. No package install or network is needed.

```sh
node cli.mjs demo
node cli.mjs archive
node cli.mjs solve examples/panel.csv > my-proof.json
node cli.mjs verify examples/panel.json my-proof.json
```

The demo returns a minimum cap of 21/8 and rates near 0.534715 and 0.657874.
The last command prints `Verified`. The archive example uses 4,526 actual
1973 Berkeley applications in aggregate. Its observed share is 38.78%.
Holding only department and reported sex margins fixed gives **38.26% to
39.76%** under hypothetical weights from 0.5 to 2. This is a sensitivity
exercise with known counts, not an analysis of discrimination.

For the browser app, run `python3 -m http.server 3000 --bind 127.0.0.1`
in a trusted project directory, then open http://127.0.0.1:3000/ in a modern
browser. Use **Try 2.63×**, then press the slider's left arrow. That one step
makes the panel infeasible. Switch to the sparse case for a conflict that
individual category checks miss. Select cells to see the shift between the two
solutions. The chart connects at most 25 sampled caps. The slider and exports
always use a fresh solution at the selected cap.

## Bring a table

Use [the input CSV](examples/panel.csv) in a spreadsheet. Paste its full
rectangle into **Edit data** with the same header, commas or tabs, no quoting.
Number rows and columns from 1, include empty cells and repeat each target
consistently. Row 1 appears as A, column 1 as C1. Or provide [JSON](examples/panel.json).

- Use two categorical margins of 1–12 groups each. Nonnegative integer targets
  on each axis must add to the same total between 1 and 1,000,000.
- In each cell give sample size `n` from 0 to 10,000 and successes `y`
  (CSV `yes`) from 0 to n. All observations within a cell share one weight.
- Set `floor` and `cap` (CSV suffix `_x100`) in hundredths of an **absolute**
  weight, from 0 to 1000 inclusive. For example 350 means 3.50 people per
  respondent. Weights may be fractional beyond the second decimal place.
- Use plain unsigned whole numbers, unique keys and UTF-8. Inputs are limited
  to 65,536 JS characters. Use aggregates only. Refreshing resets the page.
  Download the input and proof together before leaving.
- Use **Verify proof** with the same inputs. Verification checks mathematical
  consistency. It cannot authenticate files. **Cells CSV** is an analysis
  export with exact mass in hundredths and approximate decimal weights.
  Round-trip with **Input CSV** or **Input JSON** instead.

No estimate of sampling uncertainty, representativeness, design effects,
causality or nonresponse bias is provided. These ranges do not restrict base
weight distance beyond the stated bounds. Empty cells cannot be populated.
Use a survey analysis package for design-aware estimation.

## Reproduce

[Technical report and data sources](REPORT.md) · [Tested versions](runtime.lock) · [MIT licence](LICENSE)

```sh
node --test test.mjs
node --max-old-space-size=192 benchmark.mjs > comparison.json
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
OPENBLAS_NUM_THREADS=1 .venv/bin/python -B reference.py
.venv/bin/python -B browser.py screenshots
python3 release.py source.zip
python3 release.py site.zip --site
```

The last browser check requires Chromium on PATH. Use fresh names for outputs.
Python packages are only for testing. Unzip the static package under
`rakeproof/` on a static server. No server-side calculations or third-party
scripts are used. The two simulated examples describe no real respondents.

## 简体中文

模拟社区调查中，270 人的回答经普通迭代配平后，支持延长开放时间的比例为
60.48%。固定同样的两组行列目标，把每份样本权重限制在 1 至 3.5，
可达到的比例仍在 **53.47% 到 65.79%** 之间。仅靠边际总数无法断定支持率超过六成。

运行 `node cli.mjs demo` 或按上方命令启动网页。点右上角切换语言，
试用 2.63 倍上限，再将滑块左移一步即可看到约束冲突。稀疏案例说明为什么
逐行逐列检查可能漏掉问题。伯克利案例使用 1973 年公开汇总计数，录取率已知，
练习只保留院系、原表性别分类的边际总数。

用“输入 CSV”下载模板，保留表头，按从 1 开始的行列号填满整张表，
将逗号或制表符分隔的内容粘贴到“编辑数据”。每轴 1 至 12 类，两轴目标合计相同，
总数 1 至 100 万。每格样本数最多 1 万，回答“是”的人数不可超过样本数。
下限和上限用 0 至 1000 的整数表示，350 代表权重 3.50。每格内权重相同且连续。
请只用汇总数据。刷新前保存输入和证明，在相同条件下可独立验证。明细 CSV 用于分析。

区间只描述权重敏感性，不代表抽样置信区间。不要按期待的结果挑选权重。
不处理个体基础权重、复杂抽样方差或因果推断。复现命令、版本和许可见上方。
