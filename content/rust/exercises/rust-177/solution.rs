fn peor_cajon(claves: &[usize], cajones: usize) -> i32 {
    let mut cuantas = vec![0; cajones];
    for i in 0..claves.len() {
        let cajon = claves[i] % cajones;
        cuantas[cajon] = cuantas[cajon] + 1;
    }
    let mut peor = cuantas[0];
    for i in 0..cajones {
        if cuantas[i] > peor {
            peor = cuantas[i];
        }
    }
    peor
}