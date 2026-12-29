fn sumar_en(registros: &mut [u8; 4], destino: usize, origen1: usize, origen2: usize) {
    if destino != 0 {
        registros[destino] = registros[origen1].wrapping_add(registros[origen2]);
    }
}