fn menos_frio(temperaturas: &[i32]) -> i32 {
    let mut mejor = temperaturas[0];
    for i in 0..temperaturas.len() {
        if temperaturas[i] > mejor {
            mejor = temperaturas[i];
        }
    }
    mejor
}