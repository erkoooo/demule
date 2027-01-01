# Eselkopf aus dem App-Symbol für die Menüleiste: genau das Bild, nur in Graustufen. Fell grau, Maul und Auge hell, Umriss dunkel.
# Kein „Template“: das würde macOS auf dunkler Leiste umdrehen, und er sähe aus wie ein Negativ
from PIL import Image
d=Image.open('ui/images/donkey.png').convert('RGBA');o=Image.new('RGBA',(16,16))
for y in range(16):
    for x in range(16):
        r,g,b,a=d.getpixel((x,y));l=(.3*r+.59*g+.11*b)/255
        if b>r+60 or a<100:continue
        if r>b+40 and l>=.27:v=.50+(l-.27)*.75      # Fell
        elif r>b+40:v=.13                            # Umriss
        else:v=min(1,l*1.06) if l>.3 else l*.8       # Maul, Auge, Nase
        v=round(255*min(1,v));o.putpixel((x,y),(v,v,v,255))
for n,z in (('',1),('@2x',2),('@3x',3)):
    p=Image.new('RGBA',(18*z,18*z));p.paste(o.resize((16*z,16*z),0),(z,z));p.save('kopf'+n+'.png')
