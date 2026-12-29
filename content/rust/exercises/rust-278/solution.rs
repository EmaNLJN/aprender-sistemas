fn cambiar(registros: &mut [u32; 3], fichas: &mut [[u32; 3]], sale: usize, entra: usize) {
    fichas[sale] = *registros;
    *registros = fichas[entra];
}