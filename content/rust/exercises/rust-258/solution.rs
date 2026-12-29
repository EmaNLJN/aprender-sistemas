fn se_permite(ring: u8, orden: u8, reservadas: &[u8]) -> bool {
    if ring == 0 {
        return true;
    }
    for reservada in reservadas {
        if *reservada == orden {
            return false;
        }
    }
    true
}