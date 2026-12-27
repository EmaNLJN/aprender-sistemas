fn meses(meta: i32) -> i32 {
    let mut ahorrado = 0;
    let mut meses = 0;
    while ahorrado < meta {
        ahorrado = ahorrado + 30;
        meses = meses + 1;
    }
    meses
}