# Hypertension – Breast Cancer: network analysis

Do breast cancer (BC) and hypertension (HTN) share disease genes, and do their genes sit close together on the human protein–protein interactome?

This project follows the disease-module method of Menche et al. 2015 (*Uncovering disease-disease relationships through the incomplete interactome*). Systolic blood pressure (SBP) is included as a positive control for HTN.

**In short:** at a score cutoff of 0.1, BC and HTN share 689 genes (1.71 times more than expected by chance), and their disease modules overlap on the interactome (s_AB = −0.315, z = −7.4).

## Interactive networks

Open these in your browser; there is nothing to install. Most pages are 4–8 MB, so they may take a few seconds to load.

| Diseases | Network | What it shows |
| --- | --- | --- |
| BC, HTN | [All genes][bc-htn-all] | All 4,062 BC and HTN disease genes |
| BC, HTN | [Shared bridges][bc-htn-shared] | Genes in both diseases and their neighbours |
| BC, HTN | [Cross links][bc-htn-cross] | Links between BC and HTN genes |
| BC, HTN, SBP | [All genes][bc-htn-sbp-all] | All 5,015 BC, HTN and SBP disease genes |
| BC, HTN, SBP | [Shared bridges][bc-htn-sbp-shared] | Genes in 2 or more diseases and their neighbours |
| BC, HTN, SBP | [RAS network][ras] | The 23 renin–angiotensin system (RAS) genes and the disease genes linked to them |

On each page you can:

- **Find a gene:** type its symbol in the search box, e.g. `ACE`.
- **See details:** hover over a gene. On the "All genes" and "Shared bridges" pages, zoom in to show every gene name.
- **Filter:** click a group in the legend to hide or show it.
- **Focus on your own genes:** double-click genes, or type them and click **Add**, then open them with their related genes in a new tab.
- **Save a picture:** export the whole network as a high-resolution PNG.

## Main results

Score cutoff 0.1, uniform random model, 10,000 random repeats.

| Pair | Shared genes | Fold enrichment | s_AB | z-score |
| --- | --- | --- | --- | --- |
| BC – HTN | 689 | 1.71 | −0.315 | −7.4 |
| BC – SBP | 660 | 1.39 | −0.289 | −3.5 |
| HTN – SBP (control) | 869 | 2.92 | −0.536 | −23.2 |

A negative s_AB means that the two disease modules overlap.

Each disease also forms a significant module of its own. LCC is the largest connected component of the disease genes.

| Disease | Genes on the network | Genes in the LCC | LCC z-score |
| --- | --- | --- | --- |
| BC | 2,921 | 2,674 | 14.2 |
| HTN | 1,830 | 1,292 | 6.3 |
| SBP | 2,158 | 1,533 | 5.1 |

The full write-up is in [`reports/Report.pdf`](reports/Report.pdf). See also [`reports/Method.pdf`](reports/Method.pdf).

## Run it yourself

You need Python 3 and Linux (step 2 uses the `fork` start method of `multiprocessing`).

```bash
git clone https://github.com/amirhoseinbidar/hypertension-breast-cancer-genes.git
cd hypertension-breast-cancer-genes
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Then open the project folder in an editor that runs notebooks, such as VS Code, or install JupyterLab with `pip install jupyterlab`. Run the three notebooks from the project folder in the order below.

The main packages are `pandas`, `numpy`, `networkx` (3.4 or later, for `forceatlas2_layout`) and `openpyxl`.

## Pipeline

### 1. `data_process_entrez.ipynb`: build the interactome

- Maps Entrez IDs to gene symbols with the `entrez_id` column of HGNC.
- Lists the 126 Entrez IDs that have no HGNC symbol. An optional cell (needs internet) asks NCBI whether each ID was replaced, discontinued or is still live.
- Checks that known pairs (TP53–MDM2, BRCA1–BARD1, …) are present.
- Removes self-interactions and duplicate pairs (A–B = B–A).
- Writes `outputs/interactome/`. **`interactome_both_symbols.csv`** (edges where both genes have a symbol) is the network used by the later steps.

### 2. `disease_gene_overlap.ipynb`: overlap and network measures

- **Disease genes:** genes with Open Targets `globalScore ≥ CUTOFF` (0.1) that are on the network.
- **Gene overlap** for each disease pair: Jaccard index, overlap coefficient, fold enrichment and hypergeometric p-value. A sensitivity check repeats this at cutoffs 0.2–0.5.
- **Localization** (Menche): size of the LCC and mean distance d_s to the nearest gene of the same disease.
- **Separation** (Menche): s_AB = ⟨d_AB⟩ − (⟨d_AA⟩ + ⟨d_BB⟩)/2.
- Localization and separation get a z-score against `N_SIMS = 10000` random gene sets. `RANDOM_MODEL` is `"uniform"` (Menche's full randomization) or `"degree"` (degree-matched).
- All gene-pair distances are computed once as a matrix (about 180 MB), and the random repeats run in parallel.
- Writes to `outputs/cutoff_0.1/`: `gene_overlap.csv`, `localization_<model>.csv`, `separation_<model>.csv` and `gene_lists/{BC,HTN,SBP}.txt`.

### 3. `visualize_network.ipynb`: interactive network views

- Writes the standalone HTML pages listed under [Interactive networks](#interactive-networks). They use vis-network, loaded from a CDN, so viewing them needs internet.
- Splits the big networks into Louvain modules and draws each module in its own circle. The module of every gene is saved as `<view>_modules.csv`.
- Draws genes in several diseases as pies of the disease colours.
- Saves a table of the RAS genes as `network_RAS/ras_genes_summary.csv`.
- Takes the HTML, CSS and JavaScript of the pages from `templates/`.

## Inputs

| File | Content |
| --- | --- |
| `inputs/DataS1_interactome.tsv` | Menche interactome (genes as Entrez IDs) |
| `inputs/hgnc_complete_set.txt` | HGNC table, used to map Entrez IDs to gene symbols |
| `inputs/diseases/Breast Cancer.tsv` | Open Targets gene–disease associations for BC |
| `inputs/diseases/hypertensive disorder-MONDO_0005044.tsv` | Same, for HTN |
| `inputs/diseases/systolic blood pressure-EFO_0006335.tsv` | Same, for SBP |
| `inputs/menche_sourcecode/`, `inputs/menche_paper/` | Reference code, paper and supplementary material |

## Project structure

```
├── data_process_entrez.ipynb     step 1: build the interactome
├── disease_gene_overlap.ipynb    step 2: overlap and network measures
├── visualize_network.ipynb       step 3: interactive networks
├── inputs/                       interactome, HGNC table, disease genes, Menche material
├── outputs/
│   ├── interactome/              processed interactome
│   └── cutoff_0.1/               result tables, gene lists and network pages
├── reports/                      Report.pdf and Method.pdf
├── templates/                    HTML, CSS and JavaScript of the network pages
└── requirements.txt
```

## Reference

Menche J, Sharma A, Kitsak M, et al. Uncovering disease-disease relationships through the incomplete interactome. *Science*. 2015;347(6224):1257601.

[bc-htn-all]: https://amirhoseinbidar.github.io/hypertension-breast-cancer-genes/outputs/cutoff_0.1/network_BC_HTN/all_genes.html
[bc-htn-shared]: https://amirhoseinbidar.github.io/hypertension-breast-cancer-genes/outputs/cutoff_0.1/network_BC_HTN/shared_bridges.html
[bc-htn-cross]: https://amirhoseinbidar.github.io/hypertension-breast-cancer-genes/outputs/cutoff_0.1/network_BC_HTN/cross_links.html
[bc-htn-sbp-all]: https://amirhoseinbidar.github.io/hypertension-breast-cancer-genes/outputs/cutoff_0.1/network_BC_HTN_SBP/all_genes.html
[bc-htn-sbp-shared]: https://amirhoseinbidar.github.io/hypertension-breast-cancer-genes/outputs/cutoff_0.1/network_BC_HTN_SBP/shared_bridges.html
[ras]: https://amirhoseinbidar.github.io/hypertension-breast-cancer-genes/outputs/cutoff_0.1/network_RAS/ras_network.html
