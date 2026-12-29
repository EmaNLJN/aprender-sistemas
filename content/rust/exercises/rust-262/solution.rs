fn elegir_terreno(niveles: &[usize], pedido: usize, ring: usize) -> Option<usize> {
    let lugar = pedido / 8;
    let en_nombre_de = pedido % 8;
    if lugar == 0 || lugar >= niveles.len() {
        return None;
    }
    if ring.max(en_nombre_de) > niveles[lugar] {
        return None;
    }
    Some(lugar)
}