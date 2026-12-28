fn escribir(teclas: &[i32]) -> Vec<i32> {
    let mut texto = Vec::new();
    for i in 0..teclas.len() {
        if teclas[i] == 0 {
            texto.remove(0);
        } else {
            texto.push(teclas[i]);
        }
    }
    texto
}