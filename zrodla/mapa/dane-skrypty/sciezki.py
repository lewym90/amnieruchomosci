import duckdb,time,os
t=time.time(); c=duckdb.connect(); c.execute("INSTALL spatial; LOAD spatial; INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2'; SET http_retries=8; SET http_timeout=120000;")
R="s3://overturemaps-us-west-2/release/2026-12-16.0"
c.execute(f"COPY (SELECT id,class,subclass,level_rules,road_flags,geometry FROM read_parquet('{R}/theme=transportation/type=segment/*') WHERE bbox.xmin>19.72 AND bbox.xmax<20.20 AND bbox.ymin>49.96 AND bbox.ymax<50.15 AND class IN ('footway','path','steps','cycleway','pedestrian','track')) TO 'sciezki.parquet' (FORMAT PARQUET)")
print(round(time.time()-t),os.path.getsize('sciezki.parquet')//1024,c.execute("select class,subclass,count(*) from 'sciezki.parquet' group by 1,2 order by 3 desc").fetchall())
