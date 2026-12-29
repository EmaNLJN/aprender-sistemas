fn ir_a(tabla: &[u64], direccion: u64) -> Option<u64> {
    let pagina = (direccion >> 12) as usize;
    if pagina >= tabla.len() || tabla[pagina] & 1 == 0 {
        return None;
    }
    Some((tabla[pagina] >> 12 << 12) | (direccion & 4095))
}