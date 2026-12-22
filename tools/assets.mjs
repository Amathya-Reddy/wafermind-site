// The Pages root and Astro share the same static images, fonts and styles.
import { aliases, redirect } from "./pages.mjs"
import { writeFileSync, cpSync, mkdirSync, rmSync } from 'node:fs'
rmSync('.public', { recursive: true, force: true })
mkdirSync('.public')
cpSync('assets', '.public/assets', { recursive: true })
for (const file of aliases) writeFileSync('.public/' + file, redirect(file))
