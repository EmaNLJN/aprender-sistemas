fn mas_caro(a: &i32, b: &i32) -> i32 {
    if *a > *b {
        *a
    } else {
        *b
    }
}