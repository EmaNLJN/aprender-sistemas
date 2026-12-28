fn repetidas(figuritas: &[usize]) -> i32 {
    let mut pegada = vec![false; 10];
    let mut repetidas = 0;
    for i in 0..figuritas.len() {
        if pegada[figuritas[i]] {
            repetidas = repetidas + 1;
        }
        pegada[figuritas[i]] = true;
    }
    repetidas
}