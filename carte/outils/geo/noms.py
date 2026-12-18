# Noms géographiques proposés (chaînes, déserts, forêts, fleuves) ; couche ancienne hors des nations,
# syllabes de la culture locale dans une nation. Aucun nom en « X de Y ». Propositions, rien au Registre.
import json
F=json.load(open('/tmp/geo/feat.json'))
N={('monts',10190,-2345):'Monts Arvelière',('monts',-3940,2125):'Monts Rovard',('monts',-2020,-1325):'Monts Thurdûm',('monts',3590,6415):'Monts Thaerion',
 ('desert',-4630,1825):'Désert Iunresh',('desert',10340,-3455):'Désert Grenac',('desert',50,-6965):'Désert Ulasar',('desert',-3850,-665):'Désert Tarzôn',
 ('foret',9650,6025):'Forêt Flavonia',('foret',-970,-6605):'Forêt Rhaelion',('foret',9380,-2225):'Forêt Syldûn',('foret',-5440,-35):'Forêt Ebenmark',
 ('foret',-3130,5035):'Forêt Vaelys',('foret',8000,865):'Forêt Tharael',('foret',-3400,745):'Forêt Gwenmere',('foret',8960,-5315):'Forêt Caeldûn',('foret',-700,-2645):'Forêt Rhaedys',
 ('jungle',9380,145):'Jungle Tarsyl',('jungle',-3280,-2675):'Forêt Tannmoor',('jungle',-1870,-545):'Jungle Fiorvenza',('jungle',18830,-305):'Jungle Tarhael',
 ('jungle',8780,-6065):'Jungle Rhaezôn',('jungle',-190,-5525):'Jungle Caelys',('jungle',11600,4045):'Jungle Ardoth',
 ('taiga',8540,7105):'Taïga Vaeldûn',('taiga',3950,-8285):'Taïga Toqur',('taiga',2660,7195):'Taïga Haeldûn',('taiga',2630,-9065):'Taïga Ulatai'}
out=[]
for f in F:
    n=N.get((f['k'],f['p'][0],f['p'][1]))
    if n: out.append({'k':f['k'],'nom':n,'x':f['p'][0],'y':f['p'][1],'ang':f['ang'],'len':f['len'],'nat':f['nat']})
assert len(out)==len(N), (len(out),len(N))
R={14:'Rhaelvar',3:'Toqsar',45:'Velard',40:'Wolfsenn',35:'Caelyssar',10:'Sartai',6:'Grenoise',178:'Haelys',117:'Arthaer',101:'Lagara',18:'Talwyn',30:'Moorenz',120:'Arvois',9:'Taerûn'}
for i,n in R.items(): out.append({'k':'fleuve','nom':n,'i':i})
json.dump(out,open('/tmp/geo/geo.json','w'),ensure_ascii=False); print(len(out))
