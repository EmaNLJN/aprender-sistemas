fn juntar(a: i32, b: i32) -> i32 {
    (a * 31 + b) % 1009
}

fn subir(huellas: &[i32]) -> Vec<i32> {
    let mut arriba: Vec<i32> = Vec::new();
    let mut i = 0;
    while i < huellas.len() {
        if i + 1 < huellas.len() {
            arriba.push(juntar(huellas[i], huellas[i + 1]));
        } else {
            arriba.push(juntar(huellas[i], huellas[i]));
        }
        i = i + 2;
    }
    arriba
}