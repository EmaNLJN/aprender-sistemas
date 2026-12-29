fn traducir_casa(mapa: &[u32], direccion: u32) -> u32 {
    let marco = mapa[(direccion >> 12) as usize];
    let lugar = direccion & 4096;
    (marco << 12) | lugar
}