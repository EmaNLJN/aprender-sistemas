struct Kernel {
    mapas: Vec<usize>,
    cuentas: Vec<usize>,
    libres: Vec<usize>,
    memoria: Vec<[u32; 2]>,
}

fn escribir(k: &mut Kernel, programa: usize, casa: usize, dato: u32) {
    todo!("¿hace falta copiar?")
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