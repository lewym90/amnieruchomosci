import duckdb,time
R="s3://overturemaps-us-west-2/release/2026-12-16.0"; c=duckdb.connect()
c.execute("INSTALL spatial; LOAD spatial; INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2'; SET http_retries=8; SET http_timeout=120000;")
B="bbox.xmin>19.40 AND bbox.xmax<20.72 AND bbox.ymin>49.60 AND bbox.ymax<50.34"
c.execute(f"COPY (SELECT id,names.primary AS n,subtype,class,source_tags,height,geometry FROM read_parquet('{R}/theme=base/type=infrastructure/*') WHERE {B} AND subtype IN ('power','transit','aerialway','waste_management','communication','tower')) TO 'infra.parquet' (FORMAT PARQUET)")
print(c.execute("SELECT subtype,class,count(*) FROM 'infra.parquet' GROUP BY 1,2 ORDER BY 3 DESC LIMIT 40").fetchall())
