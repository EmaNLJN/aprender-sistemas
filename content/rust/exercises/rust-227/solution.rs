struct Casa {
    cartas: i32,
    siguiente: Option<usize>,
}

fn recorrer(calle: &[Casa], primera: Option<usize>) -> i32 {
    let mut total = 0;
    let mut actual = primera;
    while let Some(i) = actual {
        total = total + calle[i].cartas;
        actual = calle[i].siguiente;
    }
    total
}