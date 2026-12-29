fn lugar_en_la_fila(fila: &[i32], numero: i32) -> Option<usize> {
    for i in 0..fila.len() {
        if fila[i] == numero {
            return Some(i);
        }
    }
    None
}