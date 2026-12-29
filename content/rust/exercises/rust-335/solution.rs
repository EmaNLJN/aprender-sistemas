struct Kernel {
    mapas: Vec<Vec<usize>>,
    cuentas: Vec<usize>,
    libres: Vec<usize>,
}

fn cerrar(k: &mut Kernel, programa: usize) {
    for pagina in 0..k.mapas[programa].len() {
        let renglon = k.mapas[programa][pagina];
        if renglon & 1 != 0 {
            let marco = renglon >> 4;
            k.cuentas[marco] = k.cuentas[marco] - 1;
            if k.cuentas[marco] == 0 {
                k.libres.push(marco);
            }
            k.mapas[programa][pagina] = 0;
        }
    }
}

// Ya está hecho: tres programas. El 0 y el 1 comparten el marco 2. La usan las pruebas.
fn tres_programas() -> Kernel {
    Kernel {
        mapas: vec![vec![0x17, 0x25], vec![0x37, 0x25], vec![0x47, 0]],
        cuentas: vec![0, 1, 2, 1, 1],
        libres: vec![],
    }
}