export function binarySearchByKey<T, U>(arr: U[], predicate: (item: U) => T, target: T): number {
    let left = 0;
    let right = arr.length - 1;

    while (left < right) {
        const mid = Math.floor((left + right) / 2);
        const value = predicate(arr[mid]);

        if (value < target) {
            left = mid + 1;
        } else if (value > target) {
            right = mid;
        } else {
            return mid;
        }
    }

    return left;
}
