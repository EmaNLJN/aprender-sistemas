fn leer_numero(memoria: &[i32], comienzo: usize, lugar: usize) -> i32 {
    let mut numero = 0;
    let casa = comienzo + lugar * 4;
    for i in 0..4 {
        numero = numero * 256 + memoria[casa + 3 - i];
    }
    numero
}