"""Shared local coordinates, tapering branch tubes and mesh layers for village trees."""

def tree_geometry(colors):
    angle = math.atan2(3, 15)
    def world(p):
        x, y, z = p
        return (x*cos(angle)-y*sin(angle), x*sin(angle)+y*cos(angle), z)

    for key, value in colors.items():
        if key not in mats:
            mats[key] = mats['wood'].copy()
            mats[key].name = key
            mats[key].use_fake_user = True
        recolor(key, value)

    # Keep geometry editable by layer without creating an object per flower or leaf.
    batches = {}
    def face_group(layer, key, points, faces):
        vs, fs, ids = batches.setdefault(layer, ([], [], []))
        offset = len(vs)
        vs.extend(world(p) for p in points)
        fs.extend(tuple(offset+i for i in face) for face in faces)
        ids.extend([list(colors).index(key)]*len(faces))

    def branch(points, radii, key='bark', sides=9):
        points = list(map(Vector,points))
        if key=='bark' and len(points)>2:
            # Round the elbows without changing the terminal or the butt.
            path=[points[0]]
            widths=[radii[0]]
            for i in range(1,len(points)-1):
                for j in (i-1,i,i+1):
                    path.append(points[i].lerp(points[j],.18))
                    widths.append(radii[i]*.82+radii[j]*.18)
            points=path+[points[-1]]
            radii=widths+[radii[-1]]
        vertices, faces = [], []
        u = Vector((0,1,0))
        for n,(p,r) in enumerate(zip(points,radii)):
            tangent = (points[min(n+1,len(points)-1)]-points[max(0,n-1)]).normalized()
            v = tangent.cross(u).normalized()
            u = v.cross(tangent)
            for j in range(sides):
                a = j*tau/sides
                vertices.append(p+(u*cos(a)+v*sin(a))*r*(1+.073*sin(j*3+n*.6)))
                if n:
                    i = (n-1)*sides+j
                    k = (n-1)*sides+(j+1)%sides
                    faces.append((i,k,k+sides,i+sides))
        faces.append(tuple(reversed(range(sides))))
        faces.append(tuple(range(len(vertices)-sides,len(vertices))))
        face_group('Branches' if key!='twig' else 'Twigs',key,vertices,faces)

    def finish():
        for label,(vertices,faces,indices) in batches.items():
            data=bpy.data.meshes.new(label)
            data.from_pydata(vertices,[],faces)
            for k in colors:data.materials.append(mats[k])
            data.polygons.foreach_set('material_index',indices)
            data.polygons.foreach_set('use_smooth',[True]*len(faces))
            data.update()
            obj=bpy.data.objects.new(label,data)
            s.collection.objects.link(obj)
    return world, branch, face_group, finish
