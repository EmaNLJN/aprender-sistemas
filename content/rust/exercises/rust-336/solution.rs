struct Kernel {
    mapas: Vec<usize>,
    cuentas: Vec<usize>,
    libres: Vec<usize>,
    memoria: Vec<[u32; 2]>,
}

fn escribir(k: &mut Kernel, programa: usize, casa: usize, dato: u32) {
    let mut marco = k.mapas[programa] >> 4;
    if k.mapas[programa] & 2 == 0 {
        if k.cuentas[marco] > 1 {
            if let Some(nuevo) = k.libres.pop() {
                k.memoria[nuevo] = k.memoria[marco];
                k.cuentas[marco] = k.cuentas[marco] - 1;
                k.cuentas[nuevo] = 1;
                marco = nuevo;
            }
        }
        k.mapas[programa] = marco << 4 | 7;
    }
    k.memoria[marco][casa] = dato;
}

// Ya está hecho: tres programas comparten el marco 1, y sólo pueden leerlo. La usan las pruebas.
fn tres_iguales() -> Kernel {
    Kernel {
        mapas: vec![0x15; 3],
        cuentas: vec![0, 3, 0, 0, 0],
        libres: vec![4, 3, 2],
        memoria: vec![[0, 0], [70, 80], [0, 0], [0, 0], [0, 0]],
    }
}