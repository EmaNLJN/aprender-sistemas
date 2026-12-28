fn camino(cuenta: i32, largo: usize) -> Vec<i32> {
    let mut digitos = vec![0; largo];
    let mut queda = cuenta;
    let mut i = largo;
    while i > 0 {
        i = i - 1;
        digitos[i] = queda % 16;
        queda = queda / 16;
    }
    digitos
}