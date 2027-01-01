# Eselkopf aus dem App-Symbol (Pixel für Pixel) für die Menüleiste: ohne Farbe, macOS macht ihn passend hell oder dunkel
from PIL import Image
d=Image.open('ui/images/donkey.png').convert('RGBA');o=Image.new('RGBA',(16,16))
for y in range(16):
    for x in range(16):
        r,g,b,a=d.getpixel((x,y));l=(.3*r+.59*g+.11*b)/255
        if b>r+60 or a<100:t=0
        elif r>b+40 and l<.27:t=1            # Umriss im Fell
        elif r>b+30:t=min(.8,max(.3,1.0-.75*l)) # Fell
        else:t=max(0,min(1,1.12-1.2*l))          # Maul, Auge, Nase
        o.putpixel((x,y),(0,0,0,round(255*t)))
for n,z in (('',1),('@2x',2),('@3x',3)):
    p=Image.new('RGBA',(18*z,18*z));p.paste(o.resize((16*z,16*z),0),(z,z));p.save('kopfTemplate'+n+'.png')
