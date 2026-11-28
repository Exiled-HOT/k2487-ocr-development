"""Run identical fixtures against a candidate reader. Expected JSON is a field->total map."""
import argparse,csv,json,time
from pathlib import Path
from vision import scan,aggregate,Matcher,Digits,load_catalog

def evaluate(expected,actual):
    results=[]
    for key,qty in sorted(expected.items()):
        value=actual.get(key)
        results.append({'field':key,'expected':qty,'recognized':value,'result':'exact' if value==qty else 'deferred' if value is None else 'incorrect'})
    for key,value in sorted(actual.items()):
        if key not in expected and value is not None:results.append({'field':key,'expected':None,'recognized':value,'result':'unexpected'})
    return results

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--expected',required=True,type=Path);parser.add_argument('--csv',type=Path);parser.add_argument('screenshots',nargs='+');args=parser.parse_args()
    start=time.perf_counter();pages,records=scan(args.screenshots,Matcher(load_catalog()),Digits());seconds=time.perf_counter()-start;expected=json.loads(args.expected.read_text());actual={r['key']:r['quantity'] for r in aggregate(records)};results=evaluate(expected,actual)
    print(json.dumps({'seconds':round(seconds,3),'pages':pages,'results':results},indent=2))
    if args.csv:
        with args.csv.open('w',newline='') as f:w=csv.DictWriter(f,fieldnames=['field','expected','recognized','result']);w.writeheader();w.writerows(results)
if __name__=='__main__':main()
