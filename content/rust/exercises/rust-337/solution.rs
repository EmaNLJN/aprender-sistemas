struct Computadora {
    prometido: Vec<usize>,
    mapa: Vec<usize>,
    recuerdos: [(usize, usize); 2],
    turno: usize,
    libres: Vec<usize>,
    memoria: Vec<u32>,
    caminatas: usize,
}

fn ubicar(c: &mut Computadora, direccion: usize, escribe: bool) -> Option<usize> {
    let pagina = direccion >> 4;
    let mut renglon = recordado(c, pagina);
    if renglon == 0 {
        c.caminatas = c.caminatas + 1;
        if c.mapa[pagina] & 1 == 0 && !atender_falla(c, pagina) {
            return None;
        }
        renglon = c.mapa[pagina];
        recordar(c, pagina, renglon);
    }
    if renglon & 4 == 0 || escribe && renglon & 2 == 0 {
        return None;
    }
    Some((renglon >> 4) * 16 + (direccion & 15))
}

// Ya está hecha: el renglón que la MMU recuerda de esa página, o 0 si no se acuerda.
fn recordado(c: &Computadora, pagina: usize) -> usize {
    for (anotada, renglon) in c.recuerdos {
        if anotada == pagina && renglon != 0 {
            return renglon;
        }
    }
    0
}

// Ya está hecha: anota un renglón en el lugar que le toca, por turno.
fn recordar(c: &mut Computadora, pagina: usize, renglon: usize) {
    c.recuerdos[c.turno] = (pagina, renglon);
    c.turno = (c.turno + 1) % 2;
}

// Ya está hecha: el kernel. Si la página estaba prometida, le da un marco, y la anota en el mapa.
// El permiso lo revisa ubicar.
fn atender_falla(c: &mut Computadora, pagina: usize) -> bool {
    if c.prometido[pagina] == 0 {
        return false;
    }
    if let Some(marco) = c.libres.pop() {
        c.mapa[pagina] = marco << 4 | c.prometido[pagina];
        return true;
    }
    false
}

// Ya están hechas: lo único que ve el programa.
fn escribir(c: &mut Computadora, direccion: usize, dato: u32) -> bool {
    if let Some(casa) = ubicar(c, direccion, true) {
        c.memoria[casa] = dato;
        return true;
    }
    false
}

fn leer(c: &mut Computadora, direccion: usize) -> Option<u32> {
    if let Some(casa) = ubicar(c, direccion, false) {
        return Some(c.memoria[casa]);
    }
    None
}

// Una computadora recién prendida. La página 1 es sólo para leer, la 3 no se la prometieron,
// y la 4 es del kernel, que ya está en la memoria.
fn encender() -> Computadora {
    Computadora {
        prometido: vec![7, 5, 7, 0, 0],
        mapa: vec![0, 0, 0, 0, 0x03],
        recuerdos: [(0, 0); 2],
        turno: 0,
        libres: vec![4, 2, 3, 1],
        memoria: vec![0; 80],
        caminatas: 0,
    }
}