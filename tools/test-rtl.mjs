// Use the repository's generated fixtures only. No external job service or user input.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'wafermind-rtl-'))
try {
  execFileSync('python3', ['-B', '-m', 'unittest', 'discover', '-s', 'tests', '-p', 'test_azure*.py'], { stdio: 'inherit' })
  execFileSync('python3', ['tools/sim_matrix.py', '--repo', '.', '--out', dir, '--node', process.execPath],
    { stdio: 'inherit' })
} finally {
  rmSync(dir, { recursive: true, force: true })
}
