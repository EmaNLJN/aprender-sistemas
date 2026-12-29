fn guardar(disco: &mut [Option<u32>], dato: u32) -> Option<usize> {
    for lugar in 0..disco.len() {
        if disco[lugar].is_none() {
            disco[lugar] = Some(dato);
            return Some(lugar);
        }
    }
    None
}

fn traer(disco: &mut [Option<u32>], lugar: usize) -> Option<u32> {
    let dato = disco[lugar];
    disco[lugar] = None;
    dato
}