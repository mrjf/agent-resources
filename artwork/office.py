"""Draw the AgentDay reception desk at its native, low-resolution pixel scale."""
from PIL import Image, ImageDraw
import random
R=random.Random(14)
im=Image.new('RGBA',(291,113)); d=ImageDraw.Draw(im)
ink='#27483d'; dark='#34574b'; mid='#698a72'; sage='#8eae8c'; light='#b6cda3'; cream='#e6e8c8'; sun='#eff0d4'; coral='#df9365'; shade='#9db59a'
def box(x,y,w,h,c): d.rectangle([x,y,x+w-1,y+h-1],fill=c)
def poly(p,c): d.polygon(p,fill=c)
def line(p,c,w=1): d.line(p,fill=c,width=w)
def frame(x,y,w,h,base,border=ink): box(x,y,w,h,border);box(x+2,y+2,w-4,h-4,base)
# wall window with blinds and a distant skyline
frame(120,2,88,49,sage,mid); frame(123,5,82,42,'#c5ddc0',dark)
for x in range(128,202,8):
    h=R.randint(6,17);box(x,45-h,6,h,light)
    for y in range(45-h+2,42,4):box(x+1,y,2,1,sage)
for x in [129,155,179]:poly([(x,7),(x+4,7),(x-17,40),(x-21,40)],'#dde9cc')
for y in [8,14,20,26]:box(125,y,77,2,'#9db598');box(125,y,77,1,'#e7e7c9')
box(161,6,3,40,mid);box(116,49,96,3,dark);box(120,52,88,2,sage)
# In-trays and the filing cabinet
frame(220,35,36,57,sage);poly([(256,35),(265,31),(265,86),(256,92)],dark)
poly([(220,35),(229,30),(265,30),(256,35)],light)
for y in (38,55,72):
    frame(223,y,30,15,light,dark);box(234,y+3,9,3,mid);box(236,y+4,5,1,cream);box(231,y+9,13,2,dark)
frame(223,24,17,8,sage);box(222,22,20,3,cream);box(225,21,12,2,mid)
# wall clock with a square-pixel outline
d.ellipse((77,6,98,27),fill=mid);d.ellipse((76,4,97,25),fill=ink);d.ellipse((78,6,95,23),fill=cream)
box(86,7,1,3,mid);box(86,20,1,2,mid);box(80,14,2,1,mid);box(92,14,2,1,mid);line([(86,9),(86,15),(91,17)],dark,2)
# floor cast shadows with speckled edges
for n in range(470):
    x,y=R.randint(4,288),R.randint(84,111)
    if ((x-151)/136)**2+((y-98)/14)**2<1:box(x,y,2,1,'#a5bda0')
poly([(67,95),(175,81),(267,86),(195,109),(72,105)],'#a4b79a')
# A tall rubber plant; terracotta saucer and folded leaves
line([(44,82),(44,55),(40,46)],dark,2);line([(44,64),(54,54),(56,40)],dark,1)
for pts,c in [([(43,60),(28,56),(21,44),(31,45),(40,49)],mid), ([(42,52),(33,40),(33,32),(39,35),(44,45)],dark), ([(45,62),(51,49),(63,46),(59,54)],mid), ([(46,54),(49,37),(57,29),(57,38)],dark), ([(42,69),(29,67),(22,58),(33,60)],sage)]:
    poly(pts,c);line([pts[0],pts[2]],light)
poly([(32,75),(55,75),(52,95),(49,98),(38,98),(34,94)],dark);poly([(34,77),(52,77),(49,94),(39,95)],coral);box(31,72,25,5,ink);box(33,73,20,3,'#e4ac79');box(38,79,2,12,'#f3c592')
# Robot with a CRT face, ear vents, antenna, and collar
def robot(x,y,shirt,face,small=False):
    box(x+13,y-6,2,8,ink);box(x+11,y-9,6,5,ink);box(x+12,y-9,3,3,coral)
    poly([(x+2,y+24),(x+23,y+24),(x+30,y+31),(x+30,y+49),(x-2,y+49),(x-2,y+32)],ink)
    poly([(x+4,y+26),(x+22,y+26),(x+27,y+32),(x+27,y+46),(x+1,y+46),(x+1,y+32)],shirt)
    poly([(x+5,y+26),(x+11,y+32),(x+14,y+27),(x+19,y+32),(x+23,y+26)],cream)
    poly([(x+13,y+29),(x+16,y+29),(x+18,y+39),(x+14,y+42),(x+11,y+39)],coral)
    box(x-3,y+7,4,10,ink);box(x+25,y+7,5,10,ink);box(x+26,y+9,2,5,sage)
    poly([(x+2,y),(x+23,y),(x+26,y+3),(x+26,y+20),(x+23,y+23),(x+1,y+23),(x-1,y+20),(x-1,y+3)],ink)
    box(x+1,y+2,23,18,face);box(x+3,y+3,19,2,cream);frame(x+3,y+6,19,12,dark,mid)
    box(x+6,y+9,3,3,cream);box(x+16,y+9,3,3,cream);box(x+11,y+14,4,1,light)
    box(x+4,y+19,8,1,mid);box(x+19,y+19,2,1,coral)
# receptionist behind the counter; mug, monitor, paper stack, service bell
robot(159,28,mid,light)
poly([(98,70),(122,58),(213,58),(195,72)],ink);poly([(101,68),(123,60),(207,60),(193,68)],'#e8ca96')
poly([(98,70),(195,70),(195,103),(98,100)],ink);poly([(101,73),(192,73),(192,99),(101,97)],'#b59161')
poly([(195,70),(213,59),(213,92),(195,103)],dark)
for x in range(105,189,5):box(x,75,1,20,'#977c57');box(x+1,75,1,20,'#d0ad78')
frame(130,78,33,13,'#425f4b');box(134,81,2,7,cream);box(140,81,2,7,cream);box(136,84,4,2,cream);box(147,81,2,7,cream);box(149,81,5,2,cream);box(152,83,2,2,cream);box(149,85,4,1,cream);box(152,86,2,2,cream)
box(96,69,99,3,'#dfbd83')
box(118,59,14,2,ink);box(122,54,5,5,dark);frame(108,39,28,18,light);box(110,41,23,12,mid);box(112,43,12,1,sage);box(112,46,17,1,sage)
box(143,59,8,5,ink);box(144,59,6,4,cream);line([(150,60),(152,60),(152,62),(150,62)],dark)
box(179,60,10,2,ink);d.ellipse((181,55,187,61),fill=coral);box(184,54,2,2,dark)
# visiting employee holding a requisition
box(79,91,5,12,ink);box(91,91,5,12,ink);box(76,101,10,4,dark);box(90,101,11,4,dark)
robot(75,47,'#88a9a3','#ccbc91')
poly([(94,76),(106,72),(109,86),(98,90)],ink);poly([(96,77),(105,75),(107,85),(98,87)],cream);line([(98,79),(104,77)],mid);line([(99,82),(104,80)],mid)
# foreground archive box and label
poly([(229,94),(247,87),(269,90),(251,98)],'#e3c995');poly([(229,94),(251,97),(251,108),(229,104)],'#bc9b68');poly([(251,97),(269,90),(269,101),(251,108)],'#8f7856')
box(234,98,9,4,cream);box(235,100,6,1,mid)
im.save('public/office.png')
