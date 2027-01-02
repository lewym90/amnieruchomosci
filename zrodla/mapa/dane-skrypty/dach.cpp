// wejscie: wiersze: id maxh nr  [n x y kat ...]*nr ; wyjscie: id nv nf x y z ... a b c ...
#include <CGAL/Exact_predicates_inexact_constructions_kernel.h>
#include <CGAL/Polygon_with_holes_2.h>
#include <CGAL/Surface_mesh.h>
#include <CGAL/extrude_skeleton.h>
#include <CGAL/Polygon_mesh_processing/triangulate_faces.h>
#include <iostream>
#include <sstream>
#include <csetjmp>
#include <csignal>
typedef CGAL::Exact_predicates_inexact_constructions_kernel K; typedef K::FT FT; typedef K::Point_2 P2; typedef K::Point_3 P3; typedef CGAL::Polygon_2<K> Poly; typedef CGAL::Polygon_with_holes_2<K> PWH; typedef CGAL::Surface_mesh<P3> Mesh;
static sigjmp_buf skok; static void alarm_(int){ siglongjmp(skok,1); }
int main(){ std::ios::sync_with_stdio(false); std::string l; signal(SIGALRM,alarm_); CGAL::set_error_behaviour(CGAL::THROW_EXCEPTION); CGAL::set_warning_behaviour(CGAL::CONTINUE);
  std::ostringstream cichy; auto* ce=std::cerr.rdbuf(cichy.rdbuf());
  auto* stary=std::cerr.rdbuf(); (void)stary; while(std::getline(std::cin,l)){ std::istringstream s(l); long id; double mh; int nr; if(!(s>>id>>mh>>nr)) continue; PWH p; std::vector<std::vector<FT>> A; bool zle=false;
    for(int r=0;r<nr;r++){ int n; s>>n; Poly q; std::vector<FT> a; for(int i=0;i<n;i++){ double x,y,k; s>>x>>y>>k; q.push_back(P2(x,y)); a.push_back(k); } if(q.size()<3||!q.is_simple()){ zle=true; break; } bool ccw=q.is_counterclockwise_oriented(); if(ccw!=(r==0)){ zle=true; break; } if(r==0) p=PWH(q); else p.add_hole(q); A.push_back(a); }
    if(zle){ std::cout<<id<<" 0 0\n"; continue; } bool ok=false; Mesh m;
    if(sigsetjmp(skok,1)==0){ alarm(4); try{ ok=CGAL::extrude_skeleton(p,m,CGAL::parameters::angles(A).maximum_height(mh)); if(ok) CGAL::Polygon_mesh_processing::triangulate_faces(m); }catch(...){ ok=false; } alarm(0); } else ok=false;
    if(!ok){ std::cout<<id<<" 0 0\n"; continue; }
    std::ostringstream o; o.precision(7); int nf=0; std::vector<int> ix(m.num_vertices()+m.number_of_removed_vertices()); int k=0; std::ostringstream v,f; v.precision(7); for(auto x: m.vertices()){ ix[x]=k++; auto q=m.point(x); v<<' '<<q.x()<<' '<<q.y()<<' '<<q.z(); }
    for(auto x: m.faces()){ bool dno=true; int c=0; std::ostringstream t; for(auto w: CGAL::vertices_around_face(m.halfedge(x),m)){ if(CGAL::to_double(m.point(w).z())>1e-3) dno=false; t<<' '<<ix[w]; c++; } if(dno||c!=3) continue; f<<t.str(); nf++; }
    std::cout<<id<<" "<<k<<" "<<nf<<v.str()<<f.str()<<std::endl; } std::cerr.rdbuf(ce); }
