fn permisos_que_valen(renglones: &[u64]) -> u64 {
    let mut permisos = 0b111;
    for renglon in renglones {
        permisos = permisos & *renglon;
    }
    permisos
}