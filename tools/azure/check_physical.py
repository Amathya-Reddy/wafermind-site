"""CI smoke fixture inside the same small image used by physical job dispatch."""
import base64
import hashlib
import io
from pathlib import Path
import shutil
import sys
import zipfile

import ihp_service
import integrate
import physical_boot
import runtime

archive = Path(sys.argv[1])
with archive.open('rb') as f:
    digest = hashlib.file_digest(f, 'sha256').hexdigest()
print('Verifying runtime',digest,flush=True)
kit = io.BytesIO()
with zipfile.ZipFile(kit,'w') as z:
    for name in integrate.KIT:
        z.write(integrate.HERE/name, name)


def local_release(url, output):
    with archive.open('rb') as f:
        shutil.copyfileobj(f,output,1024**2)


# Only substitute the download. Exercise the real integrity, installation,
# privilege drop, process handoff and isolated build with no account keys.
physical_boot.download = local_release
request = dict(id='test',version='local',key='local',project=runtime.fixture(),
               kit=base64.b64encode(kit.getvalue()).decode(),
               physicalTools=dict(url='fixture',sha256=digest))
physical_boot.start(request,ihp_service.IMAGE,ihp_service.PYTHON)
