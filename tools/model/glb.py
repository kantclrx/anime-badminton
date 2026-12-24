import json,struct,numpy as np,io
from PIL import Image
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class G:
    def __init__(s,f):
        b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];s.j=json.loads(b[20:20+n]);s.b=b[28+n:]
    def acc(s,i):
        a=s.j['accessors'][i];v=s.j['bufferViews'][a['bufferView']];t=CT[a['componentType']];c=NC[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',0);w=np.dtype(t).itemsize*c
        if st and st!=w: return np.stack([np.frombuffer(s.b,t,c,o+k*st) for k in range(a['count'])])
        return np.frombuffer(s.b,t,a['count']*c,o).reshape(-1,c) if c>1 else np.frombuffer(s.b,t,a['count'],o)
    def img(s,i): v=s.j['bufferViews'][s.j['images'][i]['bufferView']];o=v.get('byteOffset',0);return Image.open(io.BytesIO(s.b[o:o+v['byteLength']]))
