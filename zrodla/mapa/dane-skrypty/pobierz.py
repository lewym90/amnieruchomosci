import duckdb, time, os
R="s3://overturemaps-us-west-2/release/2026-12-16.0"
c=duckdb.connect()
c.execute("INSTALL spatial; LOAD spatial; INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2'; SET http_retries=8; SET http_timeout=120000;")
# Krakow + 4 powiaty
B="bbox.xmin>19.40 AND bbox.xmax<20.72 AND bbox.ymin>49.60 AND bbox.ymax<50.34"
def q(name, sql):
    if os.path.exists(name): print(name,'jest'); return
    t=time.time(); c.execute(f"COPY ({sql}) TO '{name}' (FORMAT PARQUET)"); print(name, os.path.getsize(name)//1024,'KB',round(time.time()-t),'s',flush=True)
q('div.parquet', f"SELECT id,names.primary AS n,subtype,class,admin_level,geometry FROM read_parquet('{R}/theme=divisions/type=division_area/*') WHERE country='PL' AND bbox.xmax>19.2 AND bbox.xmin<20.9 AND bbox.ymax>49.5 AND bbox.ymin<50.4")
q('bud.parquet', f"SELECT id,names.primary AS n,height,num_floors,min_height,roof_shape,roof_height,subtype,class,has_parts,is_underground,sources[1].dataset AS src,geometry FROM read_parquet('{R}/theme=buildings/type=building/*') WHERE {B}")
q('czesci.parquet', f"SELECT id,building_id,height,num_floors,min_height,min_floor,roof_shape,roof_height,roof_direction,roof_orientation,is_underground,geometry FROM read_parquet('{R}/theme=buildings/type=building_part/*') WHERE {B}")
q('drogi.parquet', f"SELECT id,names.primary AS n,subtype,class,subclass,road_flags,level_rules,geometry FROM read_parquet('{R}/theme=transportation/type=segment/*') WHERE {B} AND (subtype='rail' OR class IN ('motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street','pedestrian'))")
q('woda.parquet', f"SELECT id,names.primary AS n,subtype,class,is_salt,geometry FROM read_parquet('{R}/theme=base/type=water/*') WHERE bbox.xmax>19.40 AND bbox.xmin<20.72 AND bbox.ymax>49.60 AND bbox.ymin<50.34")
q('zielen.parquet', f"SELECT id,names.primary AS n,subtype,class,geometry FROM read_parquet('{R}/theme=base/type=land_use/*') WHERE bbox.xmax>19.40 AND bbox.xmin<20.72 AND bbox.ymax>49.60 AND bbox.ymin<50.34 AND subtype IN ('park','recreation','cemetery','protected','golf','horticulture')")
q('las.parquet', f"SELECT id,subtype,geometry FROM read_parquet('{R}/theme=base/type=land_cover/*') WHERE bbox.xmax>19.40 AND bbox.xmin<20.72 AND bbox.ymax>49.60 AND bbox.ymin<50.34 AND subtype='forest'")
q('ziemia.parquet', f"SELECT id,names.primary AS n,subtype,class,geometry FROM read_parquet('{R}/theme=base/type=land/*') WHERE bbox.xmax>19.40 AND bbox.xmin<20.72 AND bbox.ymax>49.60 AND bbox.ymin<50.34 AND subtype IN ('forest','physical','grass')")
