fn traducir(tablas: &[[usize; 4]], direccion: usize, escribe: bool) -> Result<usize, usize> {
    let mut nota = 4;
    if escribe {
        nota = nota | 2;
    }
    let mut permisos = 7;
    let mut actual = 0;
    for corrimiento in [6, 4] {
        let renglon = tablas[actual][direccion >> corrimiento & 3];
        if renglon & 1 == 0 {
            return Err(nota);
        }
        permisos = permisos & renglon;
        actual = renglon >> 4;
    }
    if permisos & 4 == 0 || escribe && permisos & 2 == 0 {
        return Err(nota | 1);
    }
    Ok(actual * 16 + (direccion & 15))
}

// Ya está hecha: tres tablas. La 0 es la de arriba. 0x47 es el marco 4, con permisos 7.
const TORRE: [[usize; 4]; 3] = [
    [0x17, 0x25, 0x96, 0x17],
    [0x47, 0x55, 0, 0x63],
    [0x77, 0, 0, 0],
];