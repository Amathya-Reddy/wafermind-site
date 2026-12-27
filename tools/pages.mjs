import { routes, navigation } from '../src/lib/routes.ts'

export const pages = Object.values(routes).map(route => route.path.slice(1) + 'index.html')
export const aliases = navigation.filter(key => key !== 'index').map(key => key + '.html')

export function redirect(file) {
  if (!aliases.includes(file)) throw Error('Unknown legacy page')
  const { label, path } = routes[file.slice(0, -5)]
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${label} · Wafermind</title>
  <link rel="canonical" href="https://wafermind.site${path}">
  <script>location.replace('${path}' + location.search + location.hash)</script>
  <noscript><meta http-equiv="refresh" content="0;url=${path}"></noscript>
</head>
<body><a href="${path}">Continue to ${label}</a></body>
</html>
`
}
