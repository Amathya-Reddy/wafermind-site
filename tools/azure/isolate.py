"""Drop identity, network access and ambient permissions before reading RTL."""
import ctypes as C, errno, os, resource, runpy, sys
def sandbox():
    if os.uname().machine!='x86_64' or os.getuid()!=10001:
        raise RuntimeError('Unexpected worker identity')
    resource.setrlimit(resource.RLIMIT_CORE,(0,0))
    resource.setrlimit(resource.RLIMIT_NPROC,(180,180))
    resource.setrlimit(resource.RLIMIT_FSIZE,(100663296,100663296))
    class Inst(C.Structure):
        _fields_=[('op',C.c_ushort),('yes',C.c_ubyte),('no',C.c_ubyte),('n',C.c_uint)]
    class Prog(C.Structure):
        _fields_=[('len',C.c_ushort),('insn',C.POINTER(Inst))]
    # Only x86_64 ABI. Local Unix sockets support tool IPC. No network sockets.
    deny=(6,0,0,0x50000|errno.EPERM)
    rules=[(32,0,0,4),(21,1,0,0xc000003e),deny,(32,0,0,0),(53,0,1,0x40000000),deny]
    for call in (101,165,166,272,298,304,308,310,311,321,323,425,426,427):
        rules.extend([(21,0,1,call),deny])
    rules += [(21,0,3,41),(32,0,0,16),(21,1,0,1),deny,(6,0,0,0x7fff0000)]
    inst=(Inst*len(rules))(*(Inst(*r) for r in rules))
    prog=Prog(len(rules),inst)
    libc=C.CDLL(None,use_errno=True)
    if libc.prctl(38,1,0,0,0) or libc.prctl(22,2,C.byref(prog),0,0):
        raise RuntimeError('Network isolation unavailable')
if __name__=='__main__':
    sandbox()
    sys.path.insert(0,'/opt/wm')
    runpy.run_path('/opt/wm/design.py',run_name='__main__')
