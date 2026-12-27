// The SVG includes its own styles so a downloaded chart matches the page.
export function add(parent, tag, attributes, text) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attributes))
    node.setAttribute(key, value);
  if (text != null) node.textContent = text;
  parent.append(node);
  return node;
}

export function chart(container, width, height, label) {
  container.replaceChildren();
  const svg = add(container, "svg", {
    width,
    height,
    role: "img",
    "aria-label": label,
    "font-family": "system-ui, sans-serif",
    "font-size": 12,
    fill: "#192b41",
  });
  add(svg, "rect", { width, height, fill: "white" });
  return svg;
}

export function scale(min, max, start, end) {
  return (value) =>
    min === max
      ? (start + end) / 2
      : start + ((value - min) / (max - min)) * (end - start);
}

export function colour(index) {
  return ["#1254a3", "#b03a36", "#127253", "#8747aa", "#99550f", "#08768c"][
    index % 6
  ];
}

export function grid(svg, left, top, right, bottom, xTicks, yTicks) {
  for (const [x, label] of xTicks) {
    add(svg, "line", { x1: x, x2: x, y1: top, y2: bottom, stroke: "#d6e0eb" });
    add(svg, "text", { x, y: bottom + 18, "text-anchor": "middle" }, label);
  }
  for (const [y, label] of yTicks) {
    add(svg, "line", { x1: left, x2: right, y1: y, y2: y, stroke: "#d6e0eb" });
    add(svg, "text", { x: left - 8, y: y + 4, "text-anchor": "end" }, label);
  }
  add(svg, "path", {
    d: "M" + left + " " + top + "V" + bottom + "H" + right,
    fill: "none",
    stroke: "#435770",
  });
}

export function legend(svg, lines, top) {
  lines.forEach(({ name, stroke }, i) => {
    const y = top + 20 * i;
    add(svg, "line", {
      x1: 16,
      x2: 34,
      y1: y,
      y2: y,
      stroke,
      "stroke-width": 3,
    });
    const label = add(svg, "text", { x: 42, y: y + 4 }, name);
    const full = label.textContent;
    const available = svg.width.baseVal.value - 52;
    let length = full.length;
    while (length > 1 && label.getComputedTextLength() > available) {
      length = Math.floor(length * 0.9);
      label.textContent = full.slice(0, length) + "…";
    }
    if (length < full.length) add(label, "title", {}, full);
  });
}
