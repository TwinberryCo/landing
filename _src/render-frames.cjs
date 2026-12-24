// Run from the project root with Chromium, three@0.180.0,
// esbuild@0.25.10 and playwright-core installed for development.
// CHROMIUM_PATH=/path/to/chromium node _src/render-frames.cjs
// Pass e.g. cover o-1 f-2 to regenerate a subset in every colour.
const esbuild = require('esbuild');
const { chromium } = require('playwright-core');
const { writeFileSync } = require('node:fs');
const path = require('node:path');
const colors = require('./colors.json');
const views = ['cover', ...[...'pfmot'].flatMap(model =>
  [1,0,2,3].map(view => model + '-' + view))];
const size = 3072;

async function render(names) {
  if (!names.every(name => views.includes(name))) throw Error('Unknown view');
  const bundle = await esbuild.build({
    entryPoints: ['_src/photos.js'], bundle: true, write: false,
    nodePaths: (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean)
  });
  // Release the WebGL and high-resolution canvas buffers between models.
  for (const model of 'pfmot') {
    const batch = names.filter(name => (name === 'cover' ? 'o' : name[0]) === model);
    if (batch.length) await renderModel(batch, bundle.outputFiles[0].text);
  }
}

async function renderModel(names, script) {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: {width: size, height: size} });
    const errors = [];
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', error => errors.push(error.message));
    await page.addScriptTag({ content: script });
    for (const name of names) {
      const cover = name === 'cover';
      const [model, view] = cover ? ['o', '6'] : name.split('-');
      for (const color of cover ? ['black'] : Object.keys(colors)) {
        const images = await page.evaluate(({model,view,size,color,cover}) => {
          window.preview(model.toUpperCase(), Number(view), size, .2, color);
          // Read the same supersampled frame before WebGL clears its buffer.
          const source = document.querySelector('canvas');
          const output = document.createElement('canvas');
          const ctx = output.getContext('2d');
          function encode(width,height,quality) {
            output.width = width;
            output.height = height;
            ctx.imageSmoothingQuality = 'high';
            const h = size * height / width;
            ctx.drawImage(source,0,(size-h)/2,size,h,0,0,width,height);
            const url = output.toDataURL('image/webp',quality);
            if (!url.startsWith('data:image/webp;base64,')) throw Error('WebP unavailable');
            return url.split(',')[1];
          }
          return cover ? [encode(1536,1024,.96)] : [encode(1800,1800,.96), encode(320,320,.9)];
        }, {model,view,size,color,cover});
        if (errors.length) throw Error(errors.join('\n'));
        const file = name + (color === 'black' ? '' : '-' + color) + '.webp';
        const paths = cover ? ['images/occhiali-hd.webp'] :
          ['images/models/' + file, 'images/models/thumbs/' + file];
        images.forEach((data,i) => writeFileSync(paths[i],Buffer.from(data,'base64')));
      }
      console.log('Rendered', name);
    }
  } finally {
    await browser.close();
  }
}

render(process.argv.length > 2 ? process.argv.slice(2) : views).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
