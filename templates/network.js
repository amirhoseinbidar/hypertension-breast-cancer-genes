  let nodeList = __NODES__, edgeList = __EDGES__;
  const ALL_GENES = new Map(nodeList.map(n => [n.id.toUpperCase(), n.id]));
  // "my genes" tab: the same file opened with #genes=ACE,AGT in its address shows only those genes and
  // the genes linked directly to them
  const PICKED = (new URLSearchParams(location.hash.slice(1)).get("genes") || "").split(",")
    .map(g => ALL_GENES.get(g.toUpperCase())).filter(Boolean);
  const picks = new Set(PICKED);
  if (PICKED.length) {
    const keep = new Set(PICKED);
    for (const e of edgeList) {
      if (picks.has(e.from)) keep.add(e.to);
      if (picks.has(e.to)) keep.add(e.from);
    }
    nodeList = nodeList.filter(n => keep.has(n.id)).map(({x, y, ...n}) => ({
      ...n, label: keep.size <= 200 || picks.has(n.id) ? n.id : n.label,
      title: n.title.replace("links here:", "links in the main view:")}));
    // links between two related genes are extra: hidden at first and ignored by the layout
    edgeList = edgeList.filter(e => keep.has(e.from) && keep.has(e.to)).map(({between, hidden, m1, m2, ...e}) =>
      picks.has(e.from) || picks.has(e.to) ? e : {...e, extra: true, hidden: true, physics: false});
    const names = PICKED.slice(0, 5).join(", ") + (PICKED.length > 5 ? ` and ${PICKED.length - 5} more` : "");
    document.title = document.getElementById("title").textContent = `${names} + related genes`;
    document.getElementById("modules").remove();
    document.querySelectorAll("#legend [data-group]").forEach(s => {
      s.textContent = nodeList.filter(n => n.group_name === s.dataset.group).length;
    });
    const extras = edgeList.filter(e => e.extra).length;
    document.getElementById("counts").textContent = `${nodeList.length} genes, ${edgeList.length - extras} links`;
    document.getElementById("extra-row").hidden = !extras;
    document.getElementById("extra-text").textContent = `show links between the related genes (${extras})`;
  }
  window.addEventListener("hashchange", () => location.reload());
  const nodes = new vis.DataSet(nodeList);
  const edges = new vis.DataSet(edgeList);
  // module layout: every gene has a fixed position computed in Python, so no physics is needed.
  // Small views without fixed positions (RAS, "my genes") use physics instead, frozen once the layout has settled.
  const PHYSICS = PICKED.length ? {solver: "barnesHut", barnesHut: {gravitationalConstant: -20000,
    centralGravity: 1, springLength: 130, springConstant: 0.02, avoidOverlap: 0.5},
    stabilization: {iterations: 400}} : __PHYSICS__;
  const LOOK = {  // also used for the PNG export
    nodes: {shape: "image", shapeProperties: {useBorderWithImage: false, interpolation: true},
            font: {size: 22, color: "#0b0b0b", strokeWidth: 3, strokeColor: "#fcfcfb"}},
    edges: {color: {color: "#c9c8c2", highlight: "#52514e"}, width: 1, smooth: false}
  };
  const network = new vis.Network(document.getElementById("net"), {nodes, edges}, {
    ...LOOK,
    physics: PHYSICS,
    ...(PICKED.length ? {layout: {improvedLayout: false, randomSeed: 1}} : {}),
    interaction: {hover: true, tooltipDelay: 100}
  });
  // a light background behind each module (circle) and the unlinked genes (box), with its name above
  const AREAS = PICKED.length ? [] : __AREAS__;
  function drawAreas(ctx) {
    ctx.textAlign = "center";
    for (const a of AREAS) {
      ctx.beginPath();
      if (a.r) ctx.arc(a.x, a.y, a.r, 0, 2 * Math.PI);
      else ctx.rect(a.x - a.w / 2, a.y - a.h / 2, a.w, a.h);
      ctx.fillStyle = "#f1f0ec";
      ctx.fill();
      ctx.fillStyle = "#52514e";
      ctx.font = `bold ${a.font}px sans-serif`;
      ctx.fillText(a.title, a.x, a.top - a.font * 1.3);
      ctx.font = `${a.font * 0.8}px sans-serif`;
      ctx.fillText(a.subtitle, a.x, a.top - a.font * 0.3);
    }
  }
  network.on("beforeDrawing", drawAreas);
  // zoom to everything, with a little room for the area names
  function fitAll() {
    network.fit();
    network.moveTo({scale: network.getScale() * 0.92});
  }
  const exportButton = document.getElementById("export-all");  // usable once every gene has its final position
  function layoutDone() {
    fitAll();
    exportButton.disabled = false;
  }
  if (PHYSICS) {
    network.once("stabilizationIterationsDone", () => {
      network.setOptions({physics: false});
      layoutDone();
    });
  } else {
    network.once("afterDrawing", layoutDone);
  }
  // links between modules are hidden at first (they would cover the picture); the legend switches show
  // all of them, or only the ones that touch a ticked module or the gene found with the search box
  let found = null, foundLabel = "";
  const between = document.getElementById("between");
  const moduleBoxes = [...document.querySelectorAll("#legend input[data-module]")];
  function showBetween() {
    const ticked = new Set(moduleBoxes.filter(b => b.checked).map(b => b.dataset.module));
    edges.update(edges.get({filter: e => e.between}).map(e => ({
      id: e.id, hidden: !(between.checked || ticked.has(e.m1) || ticked.has(e.m2)
                                            || e.from === found || e.to === found)})));
  }
  if (between) [between, ...moduleBoxes].forEach(b => b.addEventListener("change", showBetween));

  // gene search: zoom to the gene, circle it, and show its name and all its links
  const geneBox = document.getElementById("gene");
  const foundText = document.getElementById("found");
  const geneNames = nodes.getIds().sort();
  function matches(text) {  // names that start with the text first, then names that contain it
    const t = text.trim().toUpperCase();
    if (!t) return [];
    const starts = geneNames.filter(g => g.toUpperCase().startsWith(t));
    return starts.concat(geneNames.filter(g => g.toUpperCase().indexOf(t) > 0));
  }
  function showGene(gene, zoomOut = true) {  // null = clear the search (and zoom out, unless zoomOut is false)
    if (found !== null) nodes.update({id: found, label: foundLabel});
    found = gene;
    if (gene !== null) {
      foundLabel = nodes.get(gene).label;
      nodes.update({id: gene, label: gene});
    }
    showBetween();
    if (gene === null) {
      network.unselectAll();
      foundText.textContent = "";
      if (zoomOut) fitAll();
      return;
    }
    if (nodes.get(gene).hidden) {
      foundText.textContent = `${gene} is in a hidden group: click its group below to show it`;
    } else {
      foundText.textContent = `${gene}: ${network.getConnectedEdges(gene).filter(id => !edges.get(id).hidden).length} links in this view`;
      network.selectNodes([gene]);
    }
    network.focus(gene, {scale: 0.8, animation: {duration: 500}});
  }
  function search() {
    const text = geneBox.value.trim();
    if (!text) return showGene(null);
    if (/[\s,;]/.test(text)) return addGenes();  // several names: add them to the list
    const hits = matches(text);
    const exact = hits.find(g => g.toUpperCase() === text.toUpperCase());
    if (exact) {
      geneBox.value = exact;
      return showGene(exact);
    }
    if (found !== null) showGene(null);
    foundText.textContent = hits.length
      ? `no gene named ${text} in this view; similar names (${hits.length}): ${hits.slice(0, 8).join(", ")}${hits.length > 8 ? ", ..." : ""}`
      : `${text} is not in this view`;
  }
  document.getElementById("search").addEventListener("submit", e => { e.preventDefault(); search(); });
  geneBox.addEventListener("input", e => {
    // picking a suggestion (not typing) searches at once; so does emptying the box
    const picked = !e.inputType || e.inputType === "insertReplacementText";
    if (picked || !geneBox.value) return search();
    document.getElementById("gene-list").replaceChildren(
      ...matches(geneBox.value).slice(0, 15).map(g => new Option(g, g)));
  });
  function drawRings(ctx, all = false) {  // all: also around genes of a hidden group (for the PNG)
    function ring(gene, gap, color) {
      const node = nodes.get(gene);
      if (!node || (node.hidden && !all)) return;
      const {x, y} = network.getPosition(gene);
      ctx.beginPath();
      ctx.arc(x, y, node.size + gap, 0, 2 * Math.PI);
      ctx.strokeStyle = color;
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    picks.forEach(g => ring(g, 6, "#7b2cbf"));
    if (found !== null) ring(found, picks.has(found) ? 14 : 10, "#f5a300");
  }
  network.on("afterDrawing", ctx => drawRings(ctx));

  // zoomed in far enough, every gene on screen shows its name, also those without a label of their own
  // (drawn on top of the view only, so the PNG export keeps just the normal labels)
  const NAME_ZOOM = 0.5;  // lower = names appear earlier while zooming in
  network.on("afterDrawing", ctx => {
    if (network.getScale() < NAME_ZOOM) return;
    const {clientWidth, clientHeight} = document.getElementById("net");
    const min = network.DOMtoCanvas({x: 0, y: 0}), max = network.DOMtoCanvas({x: clientWidth, y: clientHeight});
    const {size, color, strokeWidth, strokeColor} = LOOK.nodes.font;
    ctx.save();
    ctx.font = `${size}px arial`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.lineJoin = "round";
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = strokeColor;
    for (const {id} of nodeList) {
      const {x, y} = network.getPosition(id);
      if (x < min.x - 100 || x > max.x + 100 || y < min.y - 100 || y > max.y + 100) continue;
      const node = nodes.get(id);
      if (node.hidden || node.label) continue;
      ctx.fillStyle = node.font?.color || color;
      ctx.strokeText(id, x, y + node.size + 2);
      ctx.fillText(id, x, y + node.size + 2);
    }
    ctx.restore();
  });

  // "my genes" list: add genes with the box or a double-click, then open them with their related genes in a new tab
  function showPicks() {
    document.getElementById("chips").replaceChildren(...[...picks].map(g => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.textContent = `${g} ×`;
      chip.title = `remove ${g} from the list`;
      chip.addEventListener("click", () => { picks.delete(g); showPicks(); });
      return chip;
    }));
    document.getElementById("picks-help").hidden = picks.size > 0;
    document.getElementById("picks-actions").hidden = picks.size === 0;
    document.getElementById("open-picks").href =
      location.href.split("#")[0] + "#genes=" + [...picks].map(encodeURIComponent).join(",");
    network.redraw();
  }
  function addGenes() {
    const names = geneBox.value.split(/[\s,;]+/).filter(Boolean);
    if (!names.length) return;
    const unknown = names.filter(t => !ALL_GENES.has(t.toUpperCase()));
    names.forEach(t => { if (!unknown.includes(t)) picks.add(ALL_GENES.get(t.toUpperCase())); });
    if (found !== null) showGene(null, false);  // stay where the user is looking
    geneBox.value = unknown.join(", ");
    foundText.textContent = unknown.length ? `not in this view: ${unknown.join(", ")}` : "";
    showPicks();
  }
  document.getElementById("add").addEventListener("click", addGenes);
  document.getElementById("clear-picks").addEventListener("click", () => { picks.clear(); showPicks(); });
  geneBox.addEventListener("paste", e => {  // a pasted column of names: the box would drop the line breaks
    const text = e.clipboardData.getData("text").trim();
    if (!/[\r\n]/.test(text)) return;
    e.preventDefault();
    geneBox.setRangeText(text.split(/\s+/).join(", "), geneBox.selectionStart, geneBox.selectionEnd, "end");
  });
  network.on("doubleClick", ({nodes: [gene]}) => {
    if (gene === undefined) return;
    if (!picks.delete(gene)) picks.add(gene);
    showPicks();
  });
  document.getElementById("extra").addEventListener("change", e => {
    edges.update(edges.get({filter: x => x.extra}).map(x => ({id: x.id, hidden: !e.target.checked})));
  });
  showPicks();

  // PNG of the complete network, not just the part on screen: a second, off-screen network is drawn from the
  // current positions. Every gene is included, also those of a hidden group; links follow the legend switches.
  async function exportPNG() {
    // getPosition, not getPositions: that one leaves out the genes of a hidden group
    const allNodes = nodes.get().map(n => ({...n, ...network.getPosition(n.id), hidden: false}));
    const icons = [...new Set(allNodes.map(n => n.image))];
    await Promise.all(icons.map(src => Object.assign(new Image(), {src}).decode()));
    // the picture must hold every gene (and its label) and every module area with its name above
    const boxes = allNodes.map(n => [n.x - 180, n.y - 180, n.x + 180, n.y + 180]);
    for (const a of AREAS) {
      const half = Math.max(a.w / 2, 0.3 * a.font * a.title.length, 0.25 * a.font * a.subtitle.length) + a.font;
      boxes.push([a.x - half, a.top - 3 * a.font, a.x + half, a.y + a.h / 2 + a.font]);
    }
    const edge = (i, pick) => boxes.reduce((v, b) => pick(v, b[i]), boxes[0][i]);
    const x0 = edge(0, Math.min), y0 = edge(1, Math.min), x1 = edge(2, Math.max), y1 = edge(3, Math.max);
    // 2 pixels per unit, or less when the picture would pass the canvas size limit of the browser
    const w = x1 - x0, h = y1 - y0;
    const scale = Math.min(2, 30000 / w, 30000 / h, Math.sqrt(120e6 / (w * h)));
    const ratio = window.devicePixelRatio || 1;  // vis-network multiplies the canvas size by this
    const host = document.createElement("div");
    host.style.cssText = `position: fixed; left: -40000px; top: 0; width: ${w * scale / ratio}px; height: ${h * scale / ratio}px`;
    document.body.appendChild(host);
    let copy;
    try {
      copy = new vis.Network(host, {nodes: allNodes, edges: edges.get({filter: e => !e.hidden})},
                             {...LOOK, autoResize: false, physics: false, layout: {improvedLayout: false}});
      copy.on("beforeDrawing", ctx => {
        ctx.fillStyle = "#fcfcfb";  // same background as the page (a PNG is transparent otherwise)
        ctx.fillRect(x0 - w, y0 - h, 3 * w, 3 * h);
        drawAreas(ctx);
      });
      copy.on("afterDrawing", ctx => drawRings(ctx, true));
      copy.moveTo({position: {x: (x0 + x1) / 2, y: (y0 + y1) / 2}, scale: scale / ratio});
      await new Promise(done => setTimeout(done, 500));  // let the icons load into the copy
      const drawn = new Promise(done => copy.once("afterDrawing", () => setTimeout(done)));
      copy.redraw();
      await drawn;
      const png = await new Promise(done => host.querySelector("canvas").toBlob(done, "image/png"));
      if (!png) throw new Error("the browser could not create the image");
      const link = document.createElement("a");
      link.download = document.title.replace(/[^A-Za-z0-9]+/g, "_") + ".png";
      link.href = URL.createObjectURL(png);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    } finally {
      if (copy) copy.destroy();
      host.remove();
    }
  }
  exportButton.addEventListener("click", async () => {
    const text = exportButton.textContent;
    exportButton.disabled = true;
    exportButton.textContent = "Rendering full network…";
    await new Promise(done => setTimeout(done, 50));  // show the text before the heavy work starts
    try {
      await exportPNG();
    } catch (error) {
      console.error("PNG export failed:", error);
      alert("Could not export the network: " + error.message);
    } finally {
      exportButton.disabled = false;
      exportButton.textContent = text;
    }
  });
