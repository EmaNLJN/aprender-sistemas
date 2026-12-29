struct Maquina {
    mapa: Vec<Option<usize>>,
    disco: Vec<u32>,
    ocupante: Vec<Option<usize>>,
    memoria: Vec<u32>,
    turno: usize,
}

fn ubicar(m: &mut Maquina, pagina: usize) -> usize {
    if let Some(marco) = m.mapa[pagina] {
        return marco;
    }
    let marco = m.turno;
    if let Some(vieja) = m.ocupante[marco] {
        m.disco[vieja] = m.memoria[marco];
        m.mapa[vieja] = None;
    }
    m.memoria[marco] = m.disco[pagina];
    m.mapa[pagina] = Some(marco);
    m.ocupante[marco] = Some(pagina);
    m.turno = (marco + 1) % m.ocupante.len();
    marco
}

// Ya están hechas: lo que usa el programa, sin saber nada del disco.
fn escribir(m: &mut Maquina, pagina: usize, dato: u32) {
    let marco = ubicar(m, pagina);
    m.memoria[marco] = dato;
}

fn leer(m: &mut Maquina, pagina: usize) -> u32 {
    let marco = ubicar(m, pagina);
    m.memoria[marco]
}

// Una máquina con todo vacío.
fn encender(paginas: usize, marcos: usize) -> Maquina {
    Maquina {
        mapa: vec![None; paginas],
        disco: vec![0; paginas],
        ocupante: vec![None; marcos],
        memoria: vec![0; marcos],
        turno: 0,
    }
}