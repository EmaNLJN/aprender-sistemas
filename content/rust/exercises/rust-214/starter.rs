fn juntar(a: i32, b: i32) -> i32 {
    (a * 31 + b) % 1009
}

fn raiz_del_bloque(huellas: &[i32]) -> i32 {
    let mut nivel = huellas.to_vec();
    while nivel.len() > 1 {
        let mut arriba: Vec<i32> = Vec::new();
        let mut i = 0;
        while i < nivel.len() {
            if i + 1 < nivel.len() {
                arriba.push(juntar(nivel[i], nivel[i + 1]));
            } else {
                arriba.push(juntar(nivel[i], nivel[i]));
            }
            i = i + 2;
        }
        nivel = arriba;
    }
    nivel[0]
}