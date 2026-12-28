fn por_abajo(pila: &[i32], plato: i32) -> Vec<i32> {
    let mut nueva = Vec::new();
    nueva.push(plato);
    for i in 0..pila.len() {
        nueva.push(pila[i]);
    }
    nueva
}