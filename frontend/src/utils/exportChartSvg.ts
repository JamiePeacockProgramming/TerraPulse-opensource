export function exportChartSvg(container: HTMLDivElement | null, filename: string): void {
  const source = container?.querySelector<SVGSVGElement>('svg.recharts-surface');
  if (!source) {
    console.error(`Unable to export ${filename}: chart SVG is not available.`);
    return;
  }

  const svg = source.cloneNode(true) as SVGSVGElement;
  const bounds = source.getBoundingClientRect();
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  if (!svg.hasAttribute('width')) svg.setAttribute('width', String(Math.round(bounds.width)));
  if (!svg.hasAttribute('height')) svg.setAttribute('height', String(Math.round(bounds.height)));

  const blob = new Blob([new XMLSerializer().serializeToString(svg)], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
