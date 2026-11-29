# GHCP-Lumen Reality Check:

Parts of it could work today. The full system, as pitched, is a stretch. The deck is set in 2199, so it can lean on some technology that doesn't exist yet. Here is how I'd rate each part from the real science:

**Strongest, already real**
- **Far-UVC (HALO):** 222 nm light kills airborne and surface microbes and is considered safe for occupied rooms in lab studies. It is already commercial. It disinfects air and surfaces, though, not the food itself.
- **Raman spectroscopy plus deep learning (Prism):** Published work shows bacteria can be identified, including by antibiotic-resistance type, from their spectra. The gap is that this is done in labs on cultured samples. A handheld scanner reading mixed contamination on a market stall in seconds is much harder.
- **Colour-change sensors (Blush):** Printed pathogen-sensing packaging has been demonstrated, but mostly as prototypes. Getting a red-on-contamination tag that is cheap, biodegradable and free of false alarms is hard.

**Plausible but unproven at scale**
- **Plasma-activated water (Liquid Lightning):** It kills bacteria, including resistant strains, in research settings. Making fertiliser nitrates from air is also real, but it takes a lot of energy. Whether solar-powered kiosks can treat enough irrigation and aquaculture water for a city of 40 million is the biggest open question.

**Weakest, mostly not technical**
- **Superbug Weather and the Collective:** The forecast needs dense, trusted data, and the programme needs sustained funding and community buy-in. Those are organisational risks, not physics.

**Honest weaknesses a judge could raise**
1. **Coverage:** Chokepoint barriers only protect what passes through them. Contaminated soil and water upstream still reach farms.
2. **Treats symptoms:** It doesn't reduce the resistance reservoir, which keeps growing.
3. **Cost and energy:** The impact figures are labelled illustrative for that reason.
4. **Detection limits:** Scanners and tags may miss low-level contamination, and false reds could erode trust.

Its strongest argument is that resistance doesn't matter to physical kill methods, and that the layers back each other up. If one fails, another still stands. I'd frame it as a layered defence that reduces risk, not a guarantee. Backup B2 and B3 already hold the working and sources, so they are the place to address these challenges.

---

## Showcase website

**Live:** https://codess-aus.github.io/GHCP-Lumen/

An immersive, scroll-driven pitch site built with MkDocs (Material) and a custom template (`overrides/lumen.html`, `docs/css/lumen.css`, `docs/js/lumen.js`). Sound is synthesised live with the Web Audio API, and the site deploys to GitHub Pages via `.github/workflows/pages.yml` on every push to `main`.

Run locally:

```bash
pip install -r requirements.txt
mkdocs serve
```
