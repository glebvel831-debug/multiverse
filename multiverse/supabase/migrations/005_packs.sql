insert into packs(name,cost,size,weights) values('Epic Pack',450,3,'{"rare":55,"epic":38,"legendary":6,"mythic":0.9,"secret":0.1}');
insert into packs(name,cost,size,weights,universe_id) select 'Universe Pack: '||name,200,3,'{"common":45,"uncommon":30,"rare":15,"epic":7,"legendary":2.5,"mythic":0.45,"secret":0.05}',id from universes;
insert into packs(name,cost,size,weights,enabled) values('Special Pack',600,5,'{"rare":50,"epic":35,"legendary":12,"mythic":2.5,"secret":0.5}',false);
