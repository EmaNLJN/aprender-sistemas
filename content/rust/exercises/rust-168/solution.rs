fn un_paso(fila: &[i32]) -> Vec<i32> {
    let mut nueva: Vec<i32> = Vec::new();
    for i in 1..fila.len() {
        nueva.push(fila[i]);
    }
    nueva
}