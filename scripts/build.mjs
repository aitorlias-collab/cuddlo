// `npm run build`.
// En Cloudflare Workers Builds (WORKERS_CI) hace el build completo de OpenNext, que es lo que
// `wrangler deploy` necesita. OpenNext vuelve a llamar a `npm run build` por dentro: esa segunda
// vez (CUDDLO_OPENNEXT=1) solo compila Next.
import { execSync } from 'node:child_process'

const run = (cmd, env = {}) => execSync(cmd, { stdio: 'inherit', env: { ...process.env, ...env } })

if (process.env.WORKERS_CI && !process.env.CUDDLO_OPENNEXT) {
  run('npx opennextjs-cloudflare build', { CUDDLO_OPENNEXT: '1' })
} else {
  run('npx next build')
}
