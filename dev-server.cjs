const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { URL } = require('node:url');

const root = __dirname;
const appEntry = path.join(root, 'frontend', 'index.html');
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function serveFile(response, filePath) {
  const contentType = mimeTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
  response.writeHead(200, {
    'Cache-Control': 'no-cache',
    'Content-Type': contentType,
  });
  fs.createReadStream(filePath).pipe(response);
}

const server = http.createServer((request, response) => {
  const requestUrl = new URL(request.url, 'http://localhost');
  let pathname;
  try {
    pathname = decodeURIComponent(requestUrl.pathname);
  } catch {
    response.writeHead(400).end('Invalid URL path');
    return;
  }

  const requestedFile = path.resolve(root, `.${pathname}`);
  if (requestedFile !== root && !requestedFile.startsWith(`${root}${path.sep}`)) {
    response.writeHead(403).end('Forbidden');
    return;
  }

  if (pathname === '/' || pathname === '/index.html') {
    serveFile(response, appEntry);
    return;
  }

  fs.stat(requestedFile, (error, stats) => {
    if (!error && stats.isFile()) {
      serveFile(response, requestedFile);
      return;
    }

    if (!path.extname(pathname) && !pathname.startsWith('/backend/')) {
      serveFile(response, appEntry);
      return;
    }

    response.writeHead(404).end('Not Found');
  });
});

server.listen(8000, '127.0.0.1', () => {
  console.log('FINDINEER available at http://127.0.0.1:8000');
  console.log('Press Ctrl+C to stop.');
});
